'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Plus, X } from 'lucide-react'
import { quotationAPI, productAPI } from '@/lib/api'
import { showToast } from '@/lib/toast'
import { useRequireAuth } from '@/lib/auth'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Modal from '@/components/ui/Modal'

interface QuotationItem {
 product_id: number
 product_name: string
 quantity: number
 unit_price: number
 specifications?: Record<string, any>
}

export default function CreateQuotationPage() {
 const router = useRouter()
 const { user } = useRequireAuth()
 const [formData, setFormData] = useState({
 customer_name: '',
 customer_email: user?.email || '',
 customer_phone: '',
 customer_address: '',
 notes: '',
 })
 const [items, setItems] = useState<QuotationItem[]>([])
 const [showProductSearch, setShowProductSearch] = useState(false)
 const [productSearch, setProductSearch] = useState('')
 const [searchResults, setSearchResults] = useState<any[]>([])
 const [loading, setLoading] = useState(false)

 const handleSearchProducts = async () => {
 if (!productSearch.trim()) return
 try {
 const results = await productAPI.search(productSearch)
 setSearchResults(results)
 } catch (error) {
 showToast('Failed to search products', 'error')
 }
 }

 const addProduct = (product: any) => {
 const item: QuotationItem = {
 product_id: product.id,
 product_name: product.name,
 quantity: 1,
          unit_price: Number(product.price) || 0,
 specifications: product.specifications,
 }
 setItems([...items, item])
 setShowProductSearch(false)
 setProductSearch('')
 setSearchResults([])
 }

 const removeItem = (index: number) => {
 setItems(items.filter((_, i) => i !== index))
 }

 const updateItemQuantity = (index: number, quantity: number) => {
 const updated = [...items]
 updated[index].quantity = quantity
 setItems(updated)
 }

 const calculateTotal = () => {
 return items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)
 }

 const handleSubmit = async (e: React.FormEvent) => {
 e.preventDefault()
 if (items.length === 0) {
 showToast('Please add at least one product', 'error')
 return
 }

 setLoading(true)
 try {
 const quotationData = {
 ...formData,
 items: items.map((item) => ({
 product_id: item.product_id,
 quantity: item.quantity,
 unit_price: item.unit_price,
 specifications: item.specifications,
 })),
 }

 const quotation = await quotationAPI.create(quotationData)
 showToast('Quotation created successfully!', 'success')
 router.push(`/quotations/${quotation.id}`)
 } catch (error: any) {
 showToast(error.response?.data?.detail || 'Failed to create quotation', 'error')
 } finally {
 setLoading(false)
 }
 }

 return (
 <div className="space-y-6">
 <div className="flex items-center justify-between">
 <Button variant="ghost" onClick={() => router.back()}>
 <ArrowLeft className="w-4 h-4 mr-2" />
 Back
 </Button>
 <h1 className="text-3xl font-bold text-[#ececec]">Create Quotation</h1>
 <div></div>
 </div>

 <form onSubmit={handleSubmit} className="space-y-6">
 <div className="bg-[#2f2f2f] rounded-lg shadow p-6 space-y-4">
 <h2 className="text-xl font-semibold text-[#ececec]">Customer Information</h2>
 
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <Input
 label="Customer Name"
 required
 value={formData.customer_name}
 onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
 />
 <Input
 label="Email"
 type="email"
 required
 value={formData.customer_email}
 onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })}
 />
 <Input
 label="Phone"
 value={formData.customer_phone}
 onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
 />
 <Input
 label="Address"
 value={formData.customer_address}
 onChange={(e) => setFormData({ ...formData, customer_address: e.target.value })}
 />
 </div>
 </div>

 <div className="bg-[#2f2f2f] rounded-lg shadow p-6 space-y-4">
 <div className="flex items-center justify-between">
 <h2 className="text-xl font-semibold text-[#ececec]">Products</h2>
 <Button
 type="button"
 onClick={() => setShowProductSearch(true)}
 >
 <Plus className="w-4 h-4 mr-2" />
 Add Product
 </Button>
 </div>

 {items.length === 0 ? (
 <p className="text-[#8e8e8e] text-center py-8">No products added yet</p>
 ) : (
 <div className="space-y-4">
 {items.map((item, index) => (
 <div key={index} className="border border-[#2f2f2f] rounded-lg p-4">
 <div className="flex items-start justify-between">
 <div className="flex-1">
 <h4 className="font-semibold text-[#ececec]">{item.product_name}</h4>
 <p className="text-sm text-[#b4b4b4] mt-1">
 ${item.unit_price.toFixed(2)} each
 </p>
 </div>
 <div className="flex items-center space-x-4">
 <div>
 <label className="text-sm text-[#b4b4b4]">Quantity</label>
 <input
 type="number"
 min="1"
 value={item.quantity}
 onChange={(e) => updateItemQuantity(index, parseInt(e.target.value) || 1)}
 className="w-20 px-2 py-1 border border-[#3d3d3d] rounded mt-1"
 />
 </div>
 <div className="text-right">
 <p className="font-semibold text-[#ececec]">
 ${(item.unit_price * item.quantity).toFixed(2)}
 </p>
 </div>
 <button
 type="button"
 onClick={() => removeItem(index)}
 className="text-red-600 hover:text-red-700"
 >
 <X className="w-5 h-5" />
 </button>
 </div>
 </div>
 </div>
 ))}
 
 <div className="border-t border-[#2f2f2f] pt-4 flex justify-end">
 <div className="text-right">
 <p className="text-lg font-semibold text-[#ececec]">
 Total: ${calculateTotal().toFixed(2)}
 </p>
 </div>
 </div>
 </div>
 )}
 </div>

 <div className="bg-[#2f2f2f] rounded-lg shadow p-6">
 <Input
 label="Notes (Optional)"
 type="textarea"
 value={formData.notes}
 onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
 className="min-h-[100px]"
 />
 </div>

 <div className="flex justify-end space-x-4">
 <Button variant="outline" type="button" onClick={() => router.back()}>
 Cancel
 </Button>
 <Button type="submit" isLoading={loading}>
 Create Quotation
 </Button>
 </div>
 </form>

 {/* Product Search Modal */}
 <Modal
 isOpen={showProductSearch}
 onClose={() => {
 setShowProductSearch(false)
 setProductSearch('')
 setSearchResults([])
 }}
 title="Search Products"
 size="lg"
 >
 <div className="space-y-4">
 <div className="flex space-x-2">
 <Input
 placeholder="Search products..."
 value={productSearch}
 onChange={(e) => setProductSearch(e.target.value)}
 onKeyPress={(e) => {
 if (e.key === 'Enter') {
 e.preventDefault()
 handleSearchProducts()
 }
 }}
 />
 <Button onClick={handleSearchProducts}>Search</Button>
 </div>

 <div className="max-h-96 overflow-y-auto space-y-2">
 {searchResults.map((product) => (
 <div
 key={product.id}
 className="border border-[#2f2f2f] rounded-lg p-4 hover:bg-[#212121] cursor-pointer"
 onClick={() => addProduct(product)}
 >
 <div className="flex items-center justify-between">
 <div>
 <h4 className="font-semibold text-[#ececec]">{product.name}</h4>
 <p className="text-sm text-[#b4b4b4]">{product.category}</p>
 </div>
 <div className="text-right">
 <p className="font-semibold text-green-600">
 ${(product.price / 100).toFixed(2)}
 </p>
 <p className="text-xs text-[#8e8e8e]">{product.stock} in stock</p>
 </div>
 </div>
 </div>
 ))}
 </div>
 </div>
 </Modal>
 </div>
 )
}


